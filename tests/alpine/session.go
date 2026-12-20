// Test ramdisk only. Feed the real terminal prompt without exposing a password
// in argv, environment variables, command tracing or the serial console.
package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"golang.org/x/sys/unix"
)

const secret = "/run/cli-test/password"

func check(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "session probe:", err)
		os.Exit(1)
	}
}

func main() {
	if os.Geteuid() == 0 || len(os.Args) != 2 {
		os.Exit(1)
	}
	switch os.Args[1] {
	case "disks", "denied":
		token, err := os.ReadFile("/run/cli-test/ovc/session")
		check(err)
		req, err := http.NewRequest(http.MethodGet, "http://127.0.0.1:8082/api/v1/disks", nil)
		check(err)
		req.Header.Set("Authorization", "Bearer "+string(token))
		client := http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		res, err := client.Do(req)
		check(err)
		defer res.Body.Close()
		if os.Args[1] == "denied" {
			if res.StatusCode != 403 {
				check(errors.New("disk inventory must require ADMIN"))
			}
			return
		}
		if res.StatusCode != 200 {
			check(errors.New("disk inventory unavailable"))
		}
		var data struct {
			Data    []json.RawMessage
			Summary *struct{ Disks int }
		}
		check(json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(&data))
		if data.Data == nil || data.Summary == nil || len(data.Data) != data.Summary.Disks {
			check(errors.New("invalid disk summary"))
		}
		fmt.Println("Openvcp Rust disk inventory passed")
	case "fabric":
		token, err := os.ReadFile("/run/cli-test/ovc/session")
		check(err)
		client := http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		fetch := func(path string, want int, needle string) {
			req, err := http.NewRequest(http.MethodGet, "http://127.0.0.1:8082"+path, nil)
			check(err)
			req.Header.Set("Authorization", "Bearer "+string(token))
			res, err := client.Do(req)
			check(err)
			defer res.Body.Close()
			body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
			check(err)
			if res.StatusCode != want || !strings.Contains(string(body), needle) {
				check(fmt.Errorf("fabric %s: status %d body %s", path, res.StatusCode, body))
			}
		}
		fetch("/api/v1/storage-pools/lab", 200, `"name":"lab"`)
		fetch("/api/v1/storage-pools/absent", 400, "not found")
		fetch("/api/v1/networks/absent", 400, "not found")
		fetch("/api/v1/networks/routes", 200, `"data"`)
		fmt.Println("Openvcp native fabric detail passed")
	case "prepare":
		password := []byte(rand.Text())
		hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
		check(err)
		f, err := os.OpenFile(secret, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		check(err)
		_, err = f.Write(password)
		check(err)
		check(f.Close())
		fmt.Println(string(hash))
	case "login":
		password, err := os.ReadFile(secret)
		check(err)
		check(os.Remove(secret))
		master, err := os.OpenFile("/dev/ptmx", os.O_RDWR|unix.O_NOCTTY, 0)
		check(err)
		defer master.Close()
		fd := int(master.Fd())
		check(unix.IoctlSetPointerInt(fd, unix.TIOCSPTLCK, 0))
		number, err := unix.IoctlGetInt(fd, unix.TIOCGPTN)
		check(err)
		slave, err := os.OpenFile(fmt.Sprintf("/dev/pts/%d", number), os.O_RDWR|unix.O_NOCTTY, 0)
		check(err)
		defer slave.Close()
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "/usr/bin/ovc", "auth", "login", "boot-test")
		cmd.Stdin = slave
		cmd.Stderr = os.Stderr
		check(cmd.Start())
		// Wait until ReadPassword has switched the input terminal to no-echo.
		for {
			check(ctx.Err())
			term, err := unix.IoctlGetTermios(int(slave.Fd()), unix.TCGETS)
			check(err)
			if term.Lflag&unix.ECHO == 0 {
				break
			}
			time.Sleep(10 * time.Millisecond)
		}
		_, err = master.Write(append(password, '\n'))
		check(err)
		check(cmd.Wait())
	default:
		os.Exit(1)
	}
}
